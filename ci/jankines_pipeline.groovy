pipeline {
    agent any

    environment {
        GIT_URL    = 'https://github.com/vishalmmca25-design/matices.git'
        GIT_BRANCH = 'main'

        // Becomes v1.0.1, v1.0.2 ... change 1.0 for a new release
        IMAGE_TAG = "v1.0.${BUILD_NUMBER}"

        WEBSOCKET_IMAGE = 'vishalmajhi/matiks-websocket-server'
        SERVER_IMAGE    = 'vishalmajhi/matiks-server'
        FRONTEND_IMAGE  = 'vishalmajhi/matiks-frontent'

        // Change these to match the file names in your docker folder
        WEBSOCKET_FILE = 'docker/web-backend/dockerfile'
        SERVER_FILE    = 'docker/http-backend/dockerfile'
        FRONTEND_FILE  = 'docker/frontent/dockerfile'
    }

    stages {
        stage('Cleanup Workspace') {
            steps {
                cleanWs()
            }
        }

        stage('Clone Repository') {
            steps {
                git branch: env.GIT_BRANCH, url: env.GIT_URL
                sh 'ls -R docker'
            }
        }

        stage('Build Docker Images') {
            steps {
                sh '''
                    docker build -f $WEBSOCKET_FILE -t $WEBSOCKET_IMAGE:$IMAGE_TAG .
                    docker build -f $SERVER_FILE    -t $SERVER_IMAGE:$IMAGE_TAG .
                    docker build -f $FRONTEND_FILE  -t $FRONTEND_IMAGE:$IMAGE_TAG .
                '''
            }
        }

        stage('Trivy Security Scan') {
            steps {
                sh '''
                    for IMAGE in $WEBSOCKET_IMAGE $SERVER_IMAGE $FRONTEND_IMAGE; do
                        trivy image --severity HIGH,CRITICAL --exit-code 0 $IMAGE:$IMAGE_TAG
                    done
                '''
            }
        }

        stage('Push to Docker Hub') {
            steps {
                withCredentials([usernamePassword(credentialsId: 'docker-hub-credentials',
                                                  usernameVariable: 'DOCKER_USER',
                                                  passwordVariable: 'DOCKER_PASS')]) {
                    sh '''
                        echo "$DOCKER_PASS" | docker login -u "$DOCKER_USER" --password-stdin
                        for IMAGE in $WEBSOCKET_IMAGE $SERVER_IMAGE $FRONTEND_IMAGE; do
                            docker push $IMAGE:$IMAGE_TAG
                            docker tag $IMAGE:$IMAGE_TAG $IMAGE:latest
                            docker push $IMAGE:latest
                        done
                    '''
                }
            }
        }

  
    }

    post {
        always {
            sh 'docker logout'
        }
    }
}